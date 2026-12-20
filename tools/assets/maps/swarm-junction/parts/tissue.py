"""Contractile bundles. The side frame is drawn up and back into a single throat."""

from math import cos, sin, tau

import numpy as np
from kit import surface
from kit.shapes import loft, rect


def tendon(k, nodes, finish='rind', flat=1, group='static', sides=12):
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
            ring.append((x,y,z) + r*(cos(a)*normal + flat*sin(a)*cross))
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


def anchor(k, x, y, w, d, group):
    # The upper lip is a shallow flange. Keep the high load-bearing spine
    # behind it so a crawler pressed against the north face stays in view.
    with k.placed(at=(x/32,-y/32,0)):
        k.plate(rect(w,d,.14),.211,at=(0,0,-.1),finish='dark')
        k.plate(rect(w-.08,d-.08,.16),.103,at=(0,0,.057),finish='iron')
        k.plate(rect(w-.26,d-.26,.18),.081,at=(0,0,.068),finish='heart')
        # Inverted box-section, its bright folded edge around a solid cheek.
        with k.placed(at=(0,-.394,.11)):
            h = d-.807
            k.plate(rect(w-.03,h,.17),.243,finish='heart',edge=.065)
            k.plate(rect(w-.08,h-.06,.24),.108,at=(0,0,.202),finish='bone',edge=.038)
            k.plate(rect(w-.24,h-.21,.22),.126,at=(0,0,.227),finish='heart',edge=.045)
            a,b = w*.5-.19, h*.5-.15
            # Branch around a single long seam, like the fork in the roof.
            # The solid folded lip is still visible between the root ends.
            for u,side in ((-.78,1),(-.49,-1),(-.27,1),(.12,-1),(.48,1),(.68,-1)):
                r = min(.27,b*.33)
                tendon(k,[(a*u-.24,side*(b+.07),.054,.097),
                          (a*u-.21,side*(b+.065),.226,r*.77),
                          (a*u,side*.73*b,.318,r),
                          (a*u+.27,side*.42*b,.326,r*.78),
                          (a*u+.51,.05*b,.28,.117)],'rind' if side>0 else 'skin',.79,sides=10)
            tendon(k,[(-a,-.54*b,.20,.12),(-.74*a,-.46*b,.285,.23),
                      (-.28*a,.22*b,.31,.246),(.37*a,.28*b,.326,.219),
                      (.77*a,.37*b,.28,.197),(a,.7*b,.22,.14)],'skin',.93)
            tendon(k,[(-a,-.44*b,.226,.065),(-.72*a,-.44*b,.403,.094),
                      (-.3*a,.16*b,.45,.106),(.16*a,.25*b,.439,.118),
                      (.58*a,.34*b,.409,.101),(.84*a,.5*b,.31,.067)],'bone',.65)
            tendon(k,[(-.86*a,-.62*b,.375,.025),(-.51*a,-.275*b,.486,.047),
                      (-.24*a,.014*b,.517,.049),(.14*a,.11*b,.518,.055),
                      (.51*a,.23*b,.49,.033),(.73*a,.45*b,.373,.018)],
                   'sap',group=group,sides=8)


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
    anchor(k,410,694,156/32,76/32,'return-vein')
    anchor(k,908,400,112/32,112/32,'outer-vein')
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
