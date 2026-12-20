"""Contractile bundles. The side frame is drawn up and back into a single throat."""

from math import cos, sin, tau

import numpy as np
from kit import surface
from kit.shapes import loft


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
    p = k.add(loft(sections, smooth=3, chamfer=.008), finish=finish, group=group)
    if finish != 'sap':
        surface.tint(p, 0x24172f, lambda v: np.clip(.46-.21*v[:,2],0,.7))
        surface.tint(p, 0xf2bc92, lambda v: np.maximum(0, surface.noise(v, 2.8, 24)-.45), .36)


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
    # Luminous slit within the highest tendon, following its curvature into the cheek.
    for path in (
        [(4.49,-1.23,.41,.023),(4.81,-1.385,.78,.047),(5.16,-1.44,1.36,.06),
         (5.61,-1.28,1.87,.056),(6.01,-.98,2.12,.059),(6.49,-.69,2.22,.032),(6.76,-.5,2.06,.018)],
        [(4.98,-.66,1.99,.021),(5.3,-.48,2.145,.033),(5.8,-.18,2.28,.057),(6.4,.04,2.29,.03),(6.62,.14,2.15,.016)],
        [(5.71,-1.23,.61,.038),(5.88,-1.51,1.04,.049),(6.02,-1.5,1.46,.086),(6.34,-1.05,1.91,.054),(6.47,-.91,1.91,.036)],
    ):
        tendon(k, path, 'sap', group='throat', sides=8)


def build(k):
    with k.placed(at=(289/32, -382/32, 0), turn=18.43494882):
        carriage(k)
