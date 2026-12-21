"""Deep shaft liners, balance gear and recessed inspection stops."""

from kit.shapes import box_tube, outline, rect


MAIN = [(496, 220), (1048, 220), (1048, 360), (964, 360),
        (964, 528), (496, 528), (440, 472), (440, 276)]
SOUTH = [(400, 728), (972, 728), (972, 814), (924, 862),
         (636, 862), (592, 818), (400, 818)]


def p(x, y, z):
    return x / 32, -y / 32, z


def block(k, finish, x, y, w, d, base, top):
    k.plate(rect(w / 32, d / 32, 0), top - base, at=p(x, y, base),
            finish=finish, group="lining", wear=.12)


def liner(k, plan):
    # Cut the entire opening in one piece per pour, including re-entrant
    # corners. Recess each lower pour slightly behind the joint above it.
    opening = outline([(x / 32, -y / 32) for x, y in plan], 0)
    # These are the structural walls. Their inner faces sit just inside
    # the iron rim so a body sliding down cannot drift under the far bank.
    # The guide rails, ladder and lights remain non-supporting trim.
    for finish, base, top, reveal in (
        ('well', -3.85, -.25, .16),
        ('night', -9.25, -3.79, .14),
        ('abyss', -29, -9.19, .12),
    ):
        k.plate(opening.inset(reveal-.48), top-base, holes=[opening.inset(reveal)],
                at=(0, 0, base), finish=finish, group='shaft', edge=0)
    # Below both inspection stops and behind the near wall at play height.
    k.plate(opening.inset(-.24), .72, at=(0,0,-28.62),
            finish='abyss', group='shaft', edge=0)


def guides(k, x, y, spacing):
    for side in (-1, 1):
        rail = x + side * spacing / 2
        for z, finish in ((-.85, 'hull'), (-5.6, 'well'), (-12.7, 'depth')):
            block(k, finish, rail, y+5, 11, 20, z-.17, z+.17)
        block(k, 'well', rail, y+15, 6, 6, -18.9, -.68)
        # Polished shoe tracks lose their reflection below the second tie.
        block(k, 'dark', rail, y+18, 3, 2, -6.2, -.75)


def balance(k, x, top):
    guides(k, x, 220, 64)
    # A short return hood takes the suspension line back into the gallery.
    block(k, 'well', x, 228, 16, 26, -.89, -.44)
    k.drum(.063, -top-.62, n=8, at=p(x, 235, (top-.62)/2), finish='brass', group='lining')
    block(k, 'dark', x, 235, 13, 9, top-.1, top+.16)
    block(k, 'pad', x, 235, 52, 13, top-2.36, top-.04)
    for i in range(5):
        z = top-.28-.39*i
        block(k, 'hull' if i < 2 else 'well', x, 238, 45, 12, z-.35, z)
    for dx in (-24, 24):
        block(k, 'hull', x+dx, 241, 5, 9, top-2.32, top-.07)
    for z in (top, top-2.18):
        block(k, 'dark', x, 236, 62, 18, z-.23, z)


def stop(k, x, y, z):
    block(k, 'depth', x, y, 86, 8, z-.25, z+1.85)
    block(k, 'well', x, y+3, 96, 13, z+1.7, z+1.98)
    block(k, 'well', x, y+11, 102, 32, z-.19, z)
    # Low recessed service slits pick out the lower storeys from the span.
    block(k, 'dark', x, y+10, 32, 9, z+1.57, z+1.86)
    block(k, 'brass', x, y+14, 25, 4, z+1.58, z+1.72)
    block(k, 'warm', x, y+16, 13 if z<-10 else 20, 2, z+1.59, z+1.69)
    for dx in (-41, 41):
        k.sweep(box_tube(.13, .16), [p(x+dx, y-4, z-1.11),
                                     p(x+dx, y+24, z-.1)], finish='depth', group='lining')


def build(k):
    service_channels(k)
    storeys(k)
    liner(k, MAIN)
    liner(k, SOUTH)
    for y, x, width in ((220, 658, 282), (728, 683, 530)):
        for z, finish in ((-2.98, 'well'), (-7.82, 'depth')):
            block(k, finish, x, y, width, 15, z-.27, z)
            block(k, finish, x, y+6, width-3, 5, z-.08, z+.04)
    for z in (-2.15, -6.55):
        block(k, 'well', 441, 374, 12, 208, z-.28, z)
    balance(k, 560, -1.65)
    balance(k, 646, -2.52)
    stop(k, 746, 220, -6.25)
    guides(k, 800, 728, 116)
    stop(k, 518, 728, -4.65)

    # Recessed amber work light under a projecting steel visor.
    block(k, 'dark', 696, 226, 23, 19, -1.39, -1.19)
    block(k, 'amber', 696, 232, 17, 8, -1.52, -1.35)
    block(k, 'warm', 696, 235, 12, 4, -1.55, -1.42)


def service_channels(k):
    """Cold pressure trunk on the east. Deep conduit runs back the cut walls."""
    rim = [(20,308),(92,236),(92,96),(172,16),(840,16),(886,62),(1164,62),
           (1276,174),(1276,324),(1288,336),(1288,912),(1156,1044),(244,1044),(20,820)]
    out = [(-147,-141),(1236,-141),(1458,81),(1458,991),(1240,1210),(154,1210),(-147,909)]

    def loop(path):
        return outline([(x/32,-y/32) for x,y in path], r=0)

    edge, far = loop(rim), loop(out)
    k.plate(far, .5, holes=[edge], at=(0,0,-3.85), finish='night', group='lining', wear=.02)
    k.plate(edge.inset(-.79), 3.08, holes=[edge.inset(-.071)], at=(0,0,-3.47),
            finish='well', group='lining', wear=.08)
    k.plate(far, 2.98, holes=[far.inset(.38)], at=(0,0,-3.67),
            finish='depth', group='lining', wear=.05)

    # Oil pipes pass through the service diaphragms, below the pressure trunk.
    for x, y, angle, length, ribs in [
        (1374, 516, 90, 956, [-458,-298,-156,-10,156,306,458]),
        (-51, 502, 90, 1030, [-496,-330,-180,-42,132,258,358,496]),
        (692, 1131, 0, 1152, [-559,-404,-211,0,211,404,559]),
        (654, -83, 0, 1300, [-633,-420,-245,0,245,420,633]),
    ]:
        with k.placed(at=p(x,y,0), turn=angle):
            for side, r in ((-1,.38),(1,.24)):
                k.drum(r, length/32, n=14, at=(0,side*.54,-1.96),
                       turn=(0,90,0), finish='well', group='lining', wear=.04)
                for pos in ribs:
                    k.drum(r+.086, .34, n=12, at=(pos/32,side*.54,-1.96),
                           turn=(0,90,0), finish='hull', group='lining', wear=.06)
            for pos in ribs:
                k.plate(rect(.20,2.77,.035), 1.99, at=(pos/32,0,-3.45),
                        finish='depth', group='lining', wear=.10)
                k.plate(rect(.32,2.87,.031), .14, at=(pos/32,0,-1.54),
                        finish='well', group='lining', wear=.07)

    # A ribbed lid keeps the adjacent lock below the cropped east wall.
    block(k,'depth',1380,448,158,113,-1.32,-.44)
    block(k,'well',1381,448,161,103,-.55,-.26)
    for y in (392,504):
        block(k,'hull',1380,y,157,8,-.56,-.11)
    for x in (1328,1381,1434):
        block(k,'depth',x,448,7,111,-.44,-.15)
    for x,y,w,d in [(1388,812,147,57),(-44,196,217,58),
                    (982,-53,56,169),(338,1142,57,147)]:
        block(k,'depth',x,y,w,d,-1.31,-.42)
        block(k,'well',x,y,w-6,d-6,-.54,-.27)


def storeys(k):
    # Sills project only into the north wall recesses. The guide shoes,
    # hoist and sliding lift cabin retain their entire swept clearance.
    for x,y,z in ((746,220,-6.25),(746,220,-12.1),(518,728,-4.65)):
        if z < -10:
            stop(k,x,y,z)
        for side in (-1,1):
            block(k,'hull' if z>-8 else 'depth',x+side*39,y+8,7,10,z-.08,z+1.79)
            block(k,'well',x+side*17,y+5,32,5,z,z+1.54)
            block(k,'slate' if z>-8 else 'well',x+side*2,y+7,2,4,z-.04,z+1.52)
            block(k,'iron' if z>-8 else 'hull',x+side*21,y+21,36,3,z-.083,z+.019)
        for dx in (-29,29):
            block(k,'dark',x+dx,y+9,9,7,z+1.05,z+1.39)
            block(k,'amber',x+dx,y+12,5,4,z+1.14,z+1.30)
        block(k,'dark',x,y+26,101,4,z-.23,z+.02)
        block(k,'hull' if z>-8 else 'well',x,y+15,63,12,z-.05,z+.031)
    # A maintenance ladder and the pair of armoured power feeders. Their
    # last clips catch light long after the uprights have gone into shadow.
    for x,y,bottom in ((622,736,-7.2),(468,248,-15.8),(811,220,-16.3)):
        # The west ladder sits on the bevel and faces into the main well.
        with k.placed(at=p(x,y,0),turn=45 if x==468 else 0):
            for dx in (-.26,.26):
                k.plate(rect(.092,.15,0),-bottom-.56,at=(dx,-.16,bottom),
                        finish='well',group='lining')
            for i in range(round((-bottom-1)/.49)):
                z = -.89-i*.49
                finish = 'slate' if z>-3.1 else 'hull' if z>-7.1 else 'depth'
                k.plate(rect(.61,.11,0),.058,at=(0,-.214,z),finish=finish,group='lining')
            for z in (-.8,-3.6,-6.25):
                k.plate(rect(.77,.63,0),.17,at=(0,.058,z),finish='dark',group='lining')
    for x in (777,795):
        for hi,lo,finish in ((-.36,-3.3,'iron'),(-3.24,-7.85,'hull'),(-7.8,-17.4,'depth')):
            k.drum(.078,hi-lo,n=8,at=p(x,740,(hi+lo)/2),finish=finish,group='lining')
    for z in (-.8,-3.3,-7.82,-12.2):
        block(k,'hull' if z>-8 else 'well',786,734,32,18,z-.18,z+.08)
        block(k,'dark',786,742,31,6,z-.105,z)
