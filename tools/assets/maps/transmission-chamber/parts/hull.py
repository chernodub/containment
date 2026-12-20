"""Pressure shell and the silent watch. Local X follows the rim, Y points outboard."""

from math import atan2, degrees, hypot, tan

from kit import surface
from kit.shapes import rect


RIM = [
    (24, 426), (104, 346), (502, 346), (568, 528), (740, 496), (800, 332),
    (800, 156), (916, 40), (1116, 40), (1116, 242), (1068, 290), (1068, 360),
    (1122, 414), (1136, 482), (1136, 656), (1120, 724), (1052, 792),
    (1052, 884), (1114, 964), (1114, 1120), (884, 1120), (784, 1020),
    (784, 910), (706, 910), (650, 972), (472, 972), (472, 1036),
    (248, 1036), (248, 956), (118, 956), (24, 862),
]
OPEN = {2, 3, 4, 13, 26}
# Distances along the edge, measured from its first vertex.
THROATS = {7: (66,), 19: (120,), 30: (46, 392)}


def block(k, x, y, bottom, w, d, top, finish, bevel=.016, group='static', wear=None):
    k.plate(rect(w, d, r=0), top-bottom, at=(x, y, bottom), finish=finish,
            edge=0 if min(w,d,top-bottom)<.148 else bevel, group=group, wear=wear)


def station(k, pitch):
    # The switchboard sits behind the hanging instrument. Leave the top open
    # so the brow cannot hide the earpiece from the south.
    block(k, 0, .49, -.48, pitch-.13, .92, .91, 'slate', .04)
    block(k, 0, .42, .87, pitch-.19, .81, 1.01, 'cold', .035)
    block(k, .42, .31, .98, .86, .42, 1.045, 'rubber')
    block(k, .42, .31, 1.02, .72, .29, 1.075, 'tread')
    # Small call keys and the diffuser along the edge of each station.
    block(k, .42, .295, 1.055, .58, .195, 1.1, 'live', group='reply')
    block(k, 0, .022, .68, pitch-.25, .085, .88, 'rubber')
    block(k, 0, .012, .72, pitch-.36, .088, .835, 'halogen', group='reply')
    block(k, 0, .75, .96, pitch-.17, .24, 2.77, 'pad')
    block(k, -.5, .61, 1.34, .68, .18, 2.62, 'enamel', .04)
    for z in (1.59, 2.33):
        block(k, -.5, .46, z-.15, .46, .32, z+.15, 'rubber', .03)
        block(k, -.5, .32, z-.104, .35, .22, z+.104, 'steel')
    # Bowed Bakelite grip and flared bells, their faces turned into the hooks.
    k.pipe([(-.5, .29, 1.59), (-.5, .125, 1.75), (-.5, .125, 2.17),
            (-.5, .29, 2.33)], radius=.078, bend=.14, n=10,
           ends=(None, None), finish='pearl')
    for z in (1.59, 2.33):
        k.lathe([(0, 0), (.107, 0), (.145, .046), (.17, .193),
                 (.15, .226), (0, .226)], sides=12, r=0, turn=(-90, 0, 0),
                at=(-.5, .065, z), finish='pearl')
    k.pipe([(-.5, .16, 1.52), (-.5, .16, 1.16), (-.08, .16, 1.16),
            (-.08, .16, 1.44), (-.08, .69, 1.44)], radius=.032, bend=.13,
           ends=(None, None), n=7, finish='rubber')
    block(k, .44, .57, 1.39, .87, .26, 2.32, 'slate', .04)
    block(k, .44, .44, 1.55, .68, .12, 2.18, 'night')
    # Recessed load meter on the inside of the call bank. The bank
    # returns together once the warning is received.
    for j in range(4):
        block(k, .218+j*.144,.363,1.653,.078,.073,1.92+j*.049,'live',group='reply')
    block(k, .44, .405, 2.27, .99, .56, 2.57, 'cold', .035)
    block(k, .44, .24, 2.41, .83, .29, 2.6, 'dark')
    block(k, .44, .24, 2.56, .71, .17, 2.627, 'live', group='reply')
    block(k, .44, .13, 2.345, .75, .09, 2.45, 'halogen', group='reply')


def hatch(k, x, h):
    # The crown breaks here, leaving a deep mouth visible even on the keel.
    block(k, x, .5, h-.39, 1.6, .84, h-.22, 'night')
    for side in (-1, 1):
        block(k, x+side*.77, .46, h-.42, .19, .9, h, 'cold', .028, wear=.86)
        block(k, x+side*.58, .48, h-.26, .12, .55, h-.15, 'ember')
    block(k, x, .82, h-.31, 1.44, .22, h-.035, 'iron', wear=.8)
    block(k, x, .76, h-.09, .89, .095, h-.015, 'ember', .01)


def crown(k, a, b, h, lit):
    if b-a < .22:
        return
    count = max(1, round((b-a)/2.65))
    pitch = (b-a)/count
    for j in range(count):
        x = a+(j+.5)*pitch
        block(k, x, .47, h-.34, pitch-.04, .86, h-.09, 'slate', .035)
        block(k, x, .48, h-.14, pitch-.15, .68, h-.05, 'cold', .025)
        if not lit and pitch > 1.45:
            block(k, x, .47, h-.117, pitch-.31, .49, h-.027, 'slate')
            block(k, x, .41, h-.079, pitch-.49, .16, h, 'iron')
        if lit and pitch > .96:
            block(k, x, .46, h-.11, pitch-.36, .51, h-.025, 'rubber')
            for y in (.34, .58):
                block(k, x, y, h-.07, pitch-.53, .125, h, 'halogen', group='reply')


def radiator(k, length, h):
    # The fin bank behind the jacket handles the drive oil. Rear supports
    # reach the full-height rib, with a working gap above the hatch caps.
    block(k,length/2,.031,-.63,length-.18,.306,.23,'slate')
    for x in (.92,length-1.08):
        block(k,x,.032,.04,.32,.41,h-.16,'slate',.042)
        block(k,x,.022,1.14,.42,.465,1.48,'iron')
        block(k,x,-.175,1.24,.239,.123,1.39,'brass')
    x=length/2-.08
    block(k,x,.02,.68,length-1.57,.14,2.52,'dark')
    block(k,x,-.026,.86,length-2.45,.16,2.35,'rubber')
    for j in range(6):
        block(k,x,-.138,.96+j*.21,length-2.53,.174,1.063+j*.21,
              'iron' if j%2 else 'slate')
    for s in (-1,1):
        block(k,x+s*.21*(length-2.1),-.111,2.31,(length-2.38)*.49,.22,2.51,'cold')
        block(k,x+s*.21*(length-2.1),-.19,2.32,(length-2.41)*.46,.18,2.395,'halogen',group='reply')
    block(k,x,-.109,.62,length-2.43,.2,.804,'slate')
    block(k,x,-.18,.647,length-2.75,.15,.73,'bus')
    block(k,x,-.236,.655,length-3,.094,.712,'live',group='reply')


def section(k, i, length, left, right, h):
    # Three elevations close the odd-length loop at 30 -> 0 without
    # coplanar shoulders. Keep the return continuous through height changes.
    step = .032 if i == 30 else .016 * (i % 2)

    def corner(end, depth, socket):
        vertex = (i + end) % len(RIM)
        # The two inward mitres consume the entire 2.44 m web at 1.69 m.
        # Taper both approaching flanges into the same short landing.
        if vertex in (22, 23) and depth > 1.25:
            depth = 1.25 + (depth - 1.25) * .55
        # Square off beyond the existing backing at the rack and hoist.
        reach = min(depth, .95) if vertex in (6, 19, 20) else depth
        if end:
            return (length + right * reach + socket, depth)
        return (-left * reach - socket, depth)

    def skin(inner, outer, bottom, top, finish, socket, bevel=.012):
        # Stagger the closed ends too, including the exposed jambs.
        outline = [corner(0, inner, socket), corner(1, inner, socket),
                   corner(1, outer, socket), corner(0, outer, socket)]
        k.plate(outline, top - bottom, at=(0, 0, bottom - step),
                r=0, edge=bevel, finish=finish)

    # Full-depth web closes the trench and leaves a recessed compression
    # channel between the broad cut face and the lower folded outer skin.
    skin(.81, 1.79, -2.75, h - .53, 'pad', .05)
    skin(.865, 1.29, h - .61, h - .145, 'slate', .027, .018)
    skin(1.25, 1.52, h - .65, h - .36, 'rubber', .015)
    skin(1.48, 1.85, -2.68, h - .29, 'hull', .029)
    skin(1.455, 1.82, h - .38, h - .225, 'dark', .022, .014)


def buttresses(kit):
    # The outer flange turns into load-bearing uprights at the two re-entrant
    # corners, and into the hoist casing at its guide rails.
    def foot(points, z):
        kit.plate([(x/32, -y/32) for x,y in points], z+2.68, edge=.032,
                  r=.092, at=(0,0,-2.68), finish='slate', wear=.19)

    foot([(499,999),(539,999),(539,1019),(525,1033),(499,1033)], .366)
    foot([(701,936),(757,936),(757,987),(737,987),(689,967)], .367)
    foot([(1116,1111),(1159,1111),(1159,1147),(1134,1167),
          (1104,1167),(1104,1122),(1116,1122)], .554)
    foot([(850,1091),(881,1122),(890,1122),(890,1155),
          (845,1155),(831,1128)], .364)
    foot([(195,986),(223,986),(223,1037),(217,1046),(195,1033)], .369)

    # Gasketed bearing covers on the broad shoulders. The west hoist
    # bearing sits below the diagonal crown, in the narrow heel of the foot.
    def bearing(x, y, z, radius):
        at = (x/32, -y/32, z)
        kit.lathe([(0, -.035), (radius, -.035), (radius, .026), (0, .026)],
                  at=at, sides=16, r=0, finish='rubber', group='static')
        seat = radius - .055
        kit.lathe([(0, .006), (seat, .006), (seat, .052),
                   (seat-.024, .076), (seat*.55, .076),
                   (seat*.55, .046), (0, .046)],
                  at=at, sides=12, r=0, finish='iron', group='static')

    bearing(730, 958, .367, .48)
    bearing(852, 1142, .364, .265)
    bearing(1130, 1143, .554, .48)


def build(kit):
    buttresses(kit)
    edges = [(b[0]-a[0], b[1]-a[1]) for a, b in zip(RIM, RIM[1:]+RIM[:1])]
    angles = [atan2(dy, dx) for dx, dy in edges]
    for i, (dx, dy) in enumerate(edges):
        if i in OPEN:
            continue
        x, y = RIM[i]
        length = hypot(dx, dy)/32
        prev, nxt = (i-1) % len(RIM), (i+1) % len(RIM)
        left = 0 if prev in OPEN else tan((angles[i]-angles[prev])/2)
        right = 0 if nxt in OPEN else tan((angles[nxt]-angles[i])/2)
        # Keep whole runs at one cut elevation. In particular, two short
        # returns around the keel would otherwise expose the sharp end of
        # each taller mitre in front of the walking surface.
        if i in (0, 1, 6, 7):
            h = 3.2
        elif 14 <= i <= 18:
            h = .68
        elif 19 <= i <= 29:
            h = .48
        else:
            h = 1.05
        with kit.placed(at=(x/32, -y/32, 0), turn=-degrees(angles[i])):
            # Mitre the backing all the way to the outer corner. Stagger
            # neighbouring shoulders so the embedded joints have no shared top.
            front = .78 if i == 1 else .375 if i in (6,7) else .035
            outline = [(-left*front-.03, front), (length+right*front+.03, front),
                       (length+right*.95+.03, .95), (-left*.95-.03, .95)]
            top = h-(.174 if i % 2 else .19)
            if i == 19:
                top = -.19
            elif i in (1, 5) or i in THROATS:
                top = h-.29
            shell = kit.plate(outline, top+.55, r=0, edge=.025,
                              at=(0, 0, -.55), finish='hull')
            surface.grime(shell, from_floor=0, amount=.46)
            if i not in (5, 19):
                section(kit, i, length, left, right, h)
            if i == 1:
                pitch = length/5
                for j in range(5):
                    with kit.placed(at=((j+.5)*pitch, 0, 0)):
                        station(kit, pitch)
                for j in range(6):
                    block(kit, .07+j*(length-.14)/5, .49, -.5, .17, .94, h, 'slate', .03)
                block(kit, length/2, .855, 2.83, length-.12, .25, 3.14, 'cold')
                continue
            if i in (6,7):
                # Recess the complete bank behind the walk plane.
                with kit.placed(at=(0,.347,0)):
                    radiator(kit,length,h)
                for end in (0,length):
                    block(kit,end,.295,-.52,.305,.48,h-.21,'hull')
            if i == 5:
                continue
            if i == 19:
                for a, b in ((0, 2.5), (5, length)):
                    block(kit, (a+b)/2, .26, -.28, b-a, .51, .29, 'slate')
                    block(kit, (a+b)/2, .25, .20, b-a-.18, .35, .34, 'iron')
                for s in (-1, 1):
                    block(kit, 3.75+1.12*s, .25, .03, .15, .41, .242, 'ember')
                continue
            start = max(.045, -left+.045)
            end = length-max(.045, -right+.045)
            for offset in THROATS.get(i, ()):
                center = offset/32
                crown(kit, start, center-.79, h, False)
                hatch(kit, center, h)
                start = center+.79
            crown(kit, start, end, h, i in (0, 5, 6, 7, 11, 12, 14, 15, 16, 25, 27))
