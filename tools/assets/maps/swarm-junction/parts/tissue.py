"""Contractile bundles. The side frame is drawn up and back into a single throat."""

from math import cos, sin, tau

import numpy as np
from kit import surface
from kit.shapes import loft, rect


def tendon(k, nodes, finish='rind', flat=1, group='static', sides=12, depth=1):
    """Sweep a fluted section along the line of tension. Each station sets its own girth."""
    path = np.array(nodes, float)
    along = np.gradient(path[:, :3], axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    normal = np.eye(3)[np.argmin(np.abs(along[0]))]
    sections = []
    for (x,y,z,radius), tangent in zip(path, along):
        normal -= tangent * (normal @ tangent)
        normal /= np.linalg.norm(normal)
        cross = np.cross(tangent, normal)
        ring = []
        for i in range(sides):
            a = tau*i/sides
            r = radius * (1 + .072*cos(3*a) - .035*sin(5*a))
            v = r*(cos(a)*normal + flat*sin(a)*cross)
            v[2] *= depth
            ring.append((x,y,z) + v)
        sections.append(ring)
    p = k.add(loft(sections, smooth=2, chamfer=.008 if sides >= 12 else 0), finish=finish, group=group)
    if finish != 'sap':
        surface.tint(p, 0x24172f, lambda v: np.clip(.46-.21*v[:,2],0,.7))
        surface.tint(p, 0xf2bc92, lambda v: np.maximum(0, surface.noise(v, 3.2, 24)-.39), .49)


def carriage(k):
    # The belly meets the frame below the last axle. Two separate roots climb the
    # carriage posts and merge over the torn roof. No belt crosses the entire car.
    tendon(k, [(4.18,-.89,-.24,.13), (4.72,-.99,-.21,.23), (5.76,-.89,.14,.53),
               (6.42,-.57,.58,.86), (6.91,.05,.79,1.10), (7.5,.87,.96,.96),
               (7.6,1.85,.78,.62), (7.52,2.4,-.14,.42)], 'heart', sides=18)
    tendon(k, [(4.33,-1.03,.31,.081),(4.59,-1.19,.4,.19),(5.14,-1.25,1.32,.23),
               (5.68,-1.04,1.91,.26),(6.37,-.5,2,.37),(7.27,.1,1.59,.53),
               (7.41,.7,1.08,.44)], 'skin', .81)
    tendon(k, [(5.28,-1.05,.29,.12),(5.63,-1.23,.56,.27),(5.98,-1.2,1.42,.37),
               (6.31,-.85,1.86,.31),(6.96,-.41,1.66,.47),(7.27,.19,1.33,.34)], 'rind')
    tendon(k, [(4.38,.93,.79,.09),(4.59,1.18,1.46,.19),(4.94,.97,1.94,.19),
               (5.55,.47,2,.24),(6.37,.11,2,.32),(7.19,.49,1.66,.44),
               (7.45,1.27,1.04,.38)], 'skin')
    tendon(k, [(5.41,1,.28,.16),(5.68,1.29,.87,.28),(5.98,1.17,1.65,.39),
               (6.28,.97,1.92,.26),(7.07,.42,1.67,.31)], 'rind')
    # Tapered slips fan from the two main cords to the cut struts and the axle.
    for nodes in (
        [(4.22,-1.03,.8,.034),(4.46,-1.14,.83,.08),(5.12,-1.26,1.46,.12),(5.7,-1,1.88,.16)],
        [(4.44,-1.03,.02,.055),(4.91,-1.18,.06,.12),(5.4,-1.23,.44,.17),(6.14,-1,.49,.32)],
        [(4.45,-1,1.74,.045),(4.84,-1.09,1.69,.105),(5.44,-1.1,1.74,.14)],
        [(4.08,.66,1.95,.04),(4.51,.59,2,.066),(4.97,.5,2.06,.105),(5.57,.45,2.09,.12)],
        [(4.38,-.87,1.86,.036),(4.71,-.81,1.98,.081),(5.29,-.48,2.05,.12),(5.85,-.13,2.14,.19),(6.56,.16,2,.19)],
        [(5.24,-.98,1.76,.08),(5.4,-.7,1.99,.1),(5.8,-.25,2.12,.1)],
        [(5.72,-1.06,.33,.13),(5.99,-1.17,.23,.175),(6.43,-1.02,.16,.29),(6.67,-.59,.46,.34)],
    ):
        tendon(k, nodes, 'bone', .73, sides=9)
    # One strand dives into the exposed rear frame below the roof rail.
    tendon(k,[(5.07,-1.09,.12,.064),(5.28,-1.26,.17,.126),
              (5.66,-1.39,.31,.143),(6.13,-1.32,.68,.164),(6.62,-1.08,1.12,.19),
              (6.88,-.65,1.31,.16)],'skin',.73)
    # Luminous slit within the highest tendon, following its curvature into the cheek.
    for path in (
        [(4.49,-1.23,.41,.023),(4.81,-1.385,.78,.047),(5.16,-1.44,1.36,.06),
         (5.61,-1.28,1.87,.056),(6.01,-.98,2.12,.059),(6.49,-.69,2.22,.032),(6.76,-.5,2.06,.018)],
        [(4.98,-.66,1.99,.021),(5.3,-.48,2.145,.033),(5.8,-.18,2.28,.057),(6.4,.04,2.29,.03),(6.62,.14,2.15,.016)],
        [(5.71,-1.23,.61,.038),(5.88,-1.51,1.04,.049),(6.02,-1.5,1.46,.086),(6.34,-1.05,1.91,.054),(6.47,-.91,1.91,.036)],
    ):
        tendon(k, path, 'sap', group='throat', sides=8)


def tensioner(k):
    # The buried end of a haulage jack. Its two fixed clevises, bolts and
    # chromed rods are still in line, even as the sliding head tears away.
    with k.placed(at=(410/32,-694/32,0)):
        k.plate(rect(4.875,2.375,.138),.16,at=(0,0,-.093),finish='dark')
        k.plate(rect(4.78,2.26,.11),.095,at=(0,0,.026),finish='hull')
        for x in (-1.94,.37,1.98):
            k.plate(rect(.36,2.29,.058),.107,at=(x,0,.044),finish='iron')
            for y in (-.99,.99):
                k.drum(.115,.062,n=6,at=(x,y,.129),finish='dark')
        k.plate(rect(.64,1.49,.082),.341,at=(-1.984,-.38,.096),finish='deep')
        k.plate(rect(.46,1.22,.052),.201,at=(-2.094,-.38,.31),finish='sea')
        for y in (.023,-.823):
            k.plate(rect(.875,.443,.082),.402,at=(-1.704,y,.072),finish='iron')
            k.plate(rect(.714,.421,.079),.173,at=(-1.666,y,.424),finish='steel')
            k.drum(.14,.08,at=(-1.79,y,.587),finish='dark')
            k.drum(.092,.083,at=(-1.79,y,.627),finish='brass',n=6)
            for x,length,r,f in ((-1.42,.354,.199,'dark'),(-1.11,1.57,.108,'alloy'),
                                 (-.59,.231,.167,'brass'),(-.398,1.77,.22,'deep')):
                k.drum(r,length,at=(x+length/2,y,.341),turn=(0,90,0),finish=f,n=12)
        k.plate(rect(.64,1.49,.17),.399,at=(.89,-.39,.068),finish='oxide')
        tendon(k,[(2.03,-.74,-.08,.256),(1.72,-.55,.19,.676),
                  (1.34,-.39,.301,.763),(.66,-.42,.318,.633),
                  (.09,-.33,.333,.462),(-.49,-.41,.2,.227),
                  (-1.52,-.404,.141,.081)],'heart',depth=.43)
        tendon(k,[(2.19,-.66,.033,.116),(1.7,-.83,.263,.335),
                  (.96,-.68,.388,.396),(.26,-.46,.431,.265),
                  (-.11,-.36,.414,.173),(-.89,-.42,.18,.048)],'skin',depth=.58)
        tendon(k,[(2.25,.25,.012,.09),(1.81,.065,.185,.234),
                  (1.26,.073,.359,.297),(.762,-.06,.382,.347),
                  (.43,-.33,.395,.246),(.31,-.85,.354,.21),
                  (.14,-1.029,.071,.091)],'rind',depth=.68)
        tendon(k,[(-.74,-.406,.156,.036),(-.127,-.285,.451,.052),
                  (.278,-.38,.543,.089),(.86,-.614,.578,.085),
                  (1.453,-.79,.511,.13),(1.99,-.75,.228,.045)],'bone',depth=.72)
        tendon(k,[(.06,-.401,.478,.02),(.34,-.489,.591,.031),
                  (.85,-.68,.62,.053),(1.47,-.84,.584,.049),
                  (1.74,-.82,.423,.022)],'sap',group='return-vein',sides=8)


def rent(k):
    # A split structural plate is being levered up from *below*. Its
    # continuous toe is thin enough to see the attack on the far edge.
    with k.placed(at=(908/32,-400/32,0)):
        k.plate(rect(3.5,3.5,.086),.186,at=(0,0,-.121),finish='dark')
        k.plate([(-1.734,-1.69),(-1.727,1.72),(1.693,1.72),(1.695,.701),
                 (.533,.556),(-.28,-.48),(-.669,-1.713)],.115,
                at=(0,0,.029),finish='slate')
        # The fractured ribs are visible between the two claws, but never
        # project over the deck edge. Their bites face the open drop.
        k.plate([(-1.72,-1.64),(-1.72,.92),(.137,.92),(.39,.73),(.142,.33),
                 (.38,-.049),(.067,-.346),(.24,-.685),(-.34,-.974),(-.54,-1.64)],
                .229,at=(0,0,.108),finish='hull',edge=.033)
        k.plate([(-1.694,-1.58),(-1.69,.874),(-.064,.874),(.131,.701),(-.144,.53),
                 (.07,.01),(-.343,-.12),(-.338,-.64),(-.614,-.981),(-.67,-1.494)],
                .16,at=(0,0,.293),finish='jacket',edge=.047)
        for y,w in ((.59,1.21),(-1.21,.744)):
            k.plate(rect(w,.142,.014),.125,at=(-1.67+w/2,y,.382),finish='iron')
        # Rounded shoulders span the damaged deck. The downward extensions
        # hug the wall inside the pit and use the non-colliding liner group.
        tendon(k,[(-1.54,.168,.143,.119),(-1.18,-.286,.302,.356),
                  (-.42,-.732,.313,.577),(.283,-.966,.292,.72),
                  (.97,-.41,.266,.772),(1.339,.17,.247,.502),
                  (1.47,.656,.049,.248)],'heart',depth=.464)
        tendon(k,[(1.663,-.54,-.093,.24),(1.44,-.46,.218,.44),
                  (.936,-.135,.338,.524),(.299,.289,.394,.43),
                  (-.392,.38,.413,.303),(-1.132,.144,.433,.209),
                  (-1.458,-.182,.379,.078)],'skin',depth=.528)
        tendon(k,[(.806,-1.659,-.084,.294),(.767,-1.347,.243,.449),
                  (.414,-1.05,.364,.416),(-.194,-.776,.37,.449),
                  (-.774,-.82,.412,.322),(-1.075,-1.029,.461,.145),
                  (-1.43,-1.397,.419,.068)],'rind',depth=.629)
        # One smaller finger hooks around the remaining steel corner.
        tendon(k,[(.894,-1.3,.16,.28),(.018,-1.351,.252,.323),
                  (-.423,-1.443,.331,.27),(-.804,-1.411,.437,.14),
                  (-1.195,-1.063,.45,.083)],'skin',depth=.598)
        tendon(k,[(1.22,-.26,.413,.169),(.793,-.084,.538,.13),
                  (.339,.431,.548,.157),(-.35,.521,.501,.124),
                  (-.708,.362,.456,.067)],'bone',depth=.739)
        for path,finish in (
            ([(.487,-1.63,-3.84,.182),(.92,-1.695,-2.61,.378),
              (1.047,-1.697,-1.33,.482),(.802,-1.689,-.493,.481),
              (.726,-1.572,.089,.415),(.652,-1.351,.291,.312)],'skin'),
            ([(1.646,-.982,-3.74,.216),(1.66,-.462,-2.31,.453),
              (1.682,-.39,-1.12,.497),(1.693,-.49,-.256,.476),
              (1.491,-.411,.192,.368),(1.24,-.312,.319,.25)],'rind'),
        ):
            tendon(k,path,finish,group='lining')
        # The hottest seam curves around the broken edge, visible well
        # below deck level, then narrows into the dark of the shaft.
        tendon(k,[(-1.146,-.94,.48,.026),(-.709,-.88,.586,.054),
                  (-.23,-.83,.656,.078),(.382,-1.107,.606,.088),
                  (.699,-1.406,.542,.076),(.856,-1.823,.334,.084),
                  (.882,-2.025,-.103,.091),(.863,-2.159,-.614,.082),
                  (1.018,-2.147,-1.34,.062),(.983,-2.054,-2.38,.028)],
               'sap',group='outer-vein',sides=9)


def fan(k, length, height, count, group):
    # The sloping tendons arch out from behind the wall cap and root in
    # the seam at the foot of the bulkhead. Their thin slips split lower down.
    for i in range(count):
        u = (i/count)**.81*length
        z = height*(.88+.12*cos(3*i))
        r = .26+.06*sin(2*i)
        tendon(k,[(u+.23,.11,-.19,r*.67),(u+.34,.06,.22*z,r),
                  (u+.68,-.006,.61*z,1.34*r),(u+1,.32,z,1.32*r),
                  (u+1.33,.81,z*.86,.97*r),(u+1.51,1.14,-.67,r*.66)],'muscle', sides=10)
        tendon(k,[(u-.17,.04,.05,.05),(u+.06,-.082,.27*z,.104),
                  (u+.57,-.16,.62*z,.19),(u+.95,.102,.94*z,.18),
                  (u+1.33,.75,z*.92,.106)],'rind',.76,sides=10)
        if i%2==0:
            tendon(k,[(u+.11,-.153,.29*z,.019),(u+.56,-.334,.6*z,.033),
                      (u+.78,-.221,.82*z,.049),(u+.94,-.049,.94*z,.029),
                      (u+1.12,.32,z,.018)],'sap',group=group,sides=8)


def build(k):
    with k.placed(at=(296/32, -380/32, 0), turn=18.43494882):
        carriage(k)
        tendon(k,[(6.63,-.43,.25,.45),(7.22,.53,.73,.85),(7.27,1.91,.73,.81),
                  (6.97,3.02,1.58,.76),(6.32,4.38,.67,.59),
                  (6.26,5.11,.22,.34)],'heart',sides=16)
        tendon(k,[(6.7,.1,1.56,.18),(7.12,1.58,1.51,.41),
                  (6.62,2.68,1.93,.36),(6.08,3.7,1.77,.27),
                  (5.79,4.97,.28,.17)],'rind')
    tensioner(k)
    rent(k)
    # The chambers narrow towards the tram, leaving the hatches and
    # central lane unoccupied. The far side of the hold is left bare.
    for x,y,turn,span,h,n,group in (
        (523,335,68.4,1.68,1.23,2,'throat'),
        (554,260,57.8,2.96,2.5,3,'throat'),
        (349,923,164.5,2.75,.65,3,'return-vein'),
        (478,911,185.8,2.41,.63,2,'return-vein'),
        (1180,157,-60.75,3.56,2.46,3,'outer-vein'),
        (1258,302,-80.06,2.65,1.06,2,'outer-vein'),
        (1194,682,-145.46,2.69,.75,2,'outer-vein'),
    ):
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            fan(k,span,h,n,group)
