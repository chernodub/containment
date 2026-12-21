"""Stationary winding engine. The drum pays out two falls to the cage below."""

from math import asin, atan2, cos, hypot, pi, sin, tau

import numpy as np
from kit import surface
from kit.shapes import box_tube, i_beam, outline, rect, round_bar


def p(x, y, z):
    return x / 32, -y / 32, z


def block(k, finish, x, y, width, depth, base, top, r=.025):
    k.plate(rect(width / 32, depth / 32, r), top - base, at=p(x, y, base), finish=finish)


def bearing(k, y):
    # A split cast bearing on the drive bed. The cheek face is clear of the flange.
    with k.placed(at=p(1006, y, 0), turn=(90, 0, 0)):
        k.plate([(-.36, .27), (.36, .27), (.31, 1.47), (.21, 1.67),
                 (-.21, 1.67), (-.31, 1.47)], .44, at=(0, 0, -.22), finish='deep')
        k.plate(rect(.77, .14, .03), .52, at=(0, .36, -.26), finish='iron')
        k.plate(rect(.72, .12, .02), .48, at=(0, 1.47, -.24), finish='steel')
        k.drum(.30, .51, n=20, at=(0, 1.45, 0), finish='sea')
        k.drum(.22, .58, n=20, at=(0, 1.45, 0), finish='iron')
        k.drum(.13, .64, n=8, at=(0, 1.45, 0), finish='brass')
        # A pocket of black grease just under the nut and a brass oiler
        # on top of the split shell. The journal is wiped only at the rim.
        k.lathe([(.119,.268),(.205,.268),(.205,.306),(.119,.306)],
                sides=16,r=0,at=(0,1.45,0),finish='rubber')
        k.drum(.067,.10,n=8,at=(0,1.779,0),turn=(90,0,0),finish='copper')
        k.drum(.084,.065,n=8,at=(0,1.824,0),turn=(90,0,0),finish='brass')
        for side in (-1,1):
            k.drum(.047,.214,n=6,at=(side*.295,1.49,0),turn=(90,0,0),finish='steel')


def drum_brake(k):
    # A machined track between the two banks of rope. The stationary shoe
    # follows the upper east quadrant and pins into the outboard pedestal.
    with k.placed(at=p(1006, 453, 1.45), turn=(90, 0, 0)):
        k.lathe([(.99, -.19), (1.082, -.19), (1.082, .19), (.99, .19)],
                sides=40, r=0, finish='steel')
        k.lathe([(1.066, -.15), (1.165, -.15), (1.165, .15), (1.066, .15)],
                arc=64, sides=10, r=0, finish='pad')
        k.lathe([(1.14, -.18), (1.255, -.18), (1.255, .18), (1.14, .18)],
                arc=60, sides=10, r=0, finish='oxide')
    block(k, 'deep', 1043, 453, 9, 15, .27, 1.61)
    block(k, 'hot', 1043, 453, 10, 13, 1.42, 1.79)
    k.drum(.115, .50, n=12, at=p(1043, 453, 1.61), turn=(90, 0, 0), finish='brass')


def keepers(k):
    # Two pressure rollers keep the returning wraps seated. The pins run
    # between cheeks sunk into the east edge of the drive bed.
    for y in (426, 485):
        for dy in (-10, 10):
            block(k, 'sea', 1045, y+dy, 6, 4, .27, 1.59)
        with k.placed(at=p(1045, y, 1.45), turn=(90, 0, 0)):
            k.drum(.083, .80, n=10, finish='brass')
            k.drum(.114, .48, n=12, finish='steel')


def engine(k):
    # Rebate all three courses of the bed for the east shutter and its stop.
    bed = [(964,360), (1048,360), (1048,528), (993,528), (993,520), (964,520)]
    foot = outline([(x/32, -y/32) for x,y in bed], r=.045)
    for finish, inset, base, top in [('pad',0,-.12,.10), ('hull',.5,.06,.27), ('iron',.75,.24,.31)]:
        bed_plate = k.plate(foot.inset(inset/32), top-base, at=(0,0,base), finish=finish)
    # The mounting foot has sheltered a patch of the old finish from oil.
    surface.subdivide(bed_plate, .102, above=.30)
    surface.tint(bed_plate, 0x202c2b, lambda v: .75+.25*surface.noise(v, 7, 36))
    surface.tint(bed_plate, 0xd4cab0, lambda v: np.clip(13.5-np.maximum(
        abs(32*v[:,0]-979), abs(32*v[:,1]+511)*1.32), 0, 1))
    for x in (970, 1040):
        for y in (369, 401, 489):
            k.drum(.083, .08, n=6, at=p(x, y, .329), finish='steel')

    # The motor and reduction housing share the drum shaft. Power comes up
    # inside the pier and into the casting from the outboard side.
    block(k, 'dark', 1000, 379, 56, 32, .27, .65, .07)
    block(k, 'sea', 994, 376, 47, 26, .59, 1.60, .21)
    k.drum(.66, .73, at=p(1006, 376, 1.45), turn=(90, 0, 0), finish='deep', n=24)
    k.drum(.48, 1.17, at=p(1006, 382, 1.45), turn=(90, 0, 0), finish='iron', n=24)
    for y in (368, 382):
        k.drum(.681, .085, n=24, at=p(1006, y, 1.45), turn=(90, 0, 0), finish='jacket')
    block(k, 'dark', 979, 376, 11, 20, 1.55, 1.74)
    k.pipe([p(1033, 395, .25), p(1033, 377, 1.18), p(1021, 377, 1.18)],
           radius=.088, bend=.14, n=10, ends=(None, None), finish='rubber')
    k.drum(.16, .29, at=p(1027, 377, 1.18), turn=(0, 90, 0), finish='brass', n=12)

    drum_brake(k)
    keepers(k)
    bearing(k, 395)
    bearing(k, 511)
    with k.placed(at=p(1006, 453, 1.45), turn=(90, 0, 0)):
        k.drum(.16, 3.92, n=16, finish='steel')
        k.drum(1.022, 2.85, n=40, finish='dark', wear=.21)
        for side in (-1, 1):
            t = side * 46 / 32
            k.drum(1.07, .122, n=40, at=(0, 0, t), finish='sea')
            k.lathe([(.94, -.074), (1.11, -.097), (1.15, -.075), (1.15, .076),
                     (1.11, .097), (.94, .074)], sides=40, at=(0, 0, t), finish='ivory')
            k.drum(.43, .22, n=20, at=(0, 0, t), finish='iron')
            for i in range(6):
                a = i * tau / 6
                k.drum(.065, .065, n=6, finish='steel',
                       at=(.78*sin(a), .78*cos(a), t + side*.079))


def headframe(k):
    # The pair of wall brackets and a deep knee under each post take the
    # moment of the overhanging boom. Nothing crosses the car's swept volume.
    for x in (840, 956):
        block(k, 'hull', x, 373, 11, 11, -18, 3.22)
        block(k, 'steel', x, 378, 6, 2, -17.9, 2.89)
        for z in (-1.70, -9.60):
            k.sweep(i_beam(.53, .36, .07, .085), [p(x, 215, z), p(x, 374, z)], finish='slate')
            k.sweep(box_tube(.24, .30), [p(x, 266, z-.12), p(x, 373, z-2.6)], finish='hull')
            block(k, 'iron', x, 221, 21, 8, z-.52, z+.51)
        block(k, 'sea', x, 373, 15, 13, 2.65, 3.25)
        k.sweep(i_beam(.4, .31, .06, .09), [p(x, 369, 3.04), p(x, 413, 3.04)], finish='deep')
    k.sweep(i_beam(.45, .39, .061, .12), [p(831,407,3.01), p(965,407,3.01)], finish='sea')
    for x in (840, 956):
        block(k, 'iron', x, 407, 13, 11, 3.21, 3.30)
        for dx in (-3.4, 3.4):
            k.drum(.062, .08, n=6, at=p(x+dx, 407, 3.311), finish='steel')
    # Stagger the wheels on two short stub axles. Their common support
    # sits BETWEEN the two rope planes, leaving the vertical runs clear.
    k.sweep(i_beam(.49, .35, .065, .13), [p(918, 398, 3.29), p(918, 460, 3.29)], finish='sea')
    for x in (865, 952):
        k.sweep(box_tube(.18, .24), [p(x, 407, 3.05), p(918, 435, 3.16)], finish='deep')
    block(k, 'iron', 915.6, 454, 51, 12, 3.12, 3.45)
    for x, sign in ((895.6, -1), (935.6, 1)):
        block(k, 'sea', x, 454, 11, 14, 3.37, 3.67)
        k.drum(.183, .49, n=20, at=p(x, 454, 3.56), turn=(90, 0, 0), finish='iron')
        k.drum(.156, .61, n=16, at=p(x, 454, 3.56), turn=(90, 0, 0), finish='ochre')
        k.drum(.102, 1.03, n=20, at=p(x, 456+sign*10, 3.56), turn=(90, 0, 0), finish='steel')


def fall(k, x, y, hand):
    # Pitch circles in the x / height plane. Continue the line tangent to
    # both circles over the sheave to its vertical tangent over the hitch.
    drum, head = 1.08, .55
    dx, dz = (1006 - x)/32, 3.56 - 1.45
    a = atan2(dz, dx) - asin((drum-head)/hypot(dx, dz))
    with k.placed(at=p(x, y, 3.56), turn=(90, 0, 0)):
        k.sheave(.613, .276, groove=.124, n=32, finish='dark')
        # Leave the oily V exposed between the painted cheeks. A bronze
        # bush and projecting hex lock retain each wheel on its stub axle.
        for side in (-1, 1):
            k.lathe([(.405, -.026), (.616, -.026), (.616, .026), (.405, .026)],
                    sides=32, r=0, at=(0, 0, side*.133), finish='ochre')
        k.drum(.223, .225, n=20, finish='iron')
        k.drum(.17, .39, n=16, finish='brass')
        k.drum(.137, .46, n=6, finish='steel')
    # Four turns with a dark channel between them. The tail buries in a
    # socket on the barrel rather than trailing free beside the flange.
    path = []
    for i in range(144, -1, -1):
        angle = a + tau*i/36
        r = drum - .17*max(0, i-141)/3
        path.append(p(1006+32*r*sin(angle), y+hand*i*5.25/36, 1.45+r*cos(angle)))
    for i in range(17):
        angle = a - (a+pi/2)*i/16
        path.append(p(x+32*head*sin(angle), y, 3.56+head*cos(angle)))
    path.append(p(x-32*head, y, 2.49))
    k.sweep(round_bar(.07, n=10), path, up=(0, 1, 0), finish='rope', wear=.22)


def build(k):
    engine(k)
    headframe(k)
    fall(k, 895.6, 436, -1)
    fall(k, 935.6, 476, 1)
