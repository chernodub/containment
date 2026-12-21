"""Laminated inspection lights in the mill's old coolant and chip returns."""

from math import cos, sin, ceil
from kit.shapes import _tube, rect, circle


# Slab index, centre in plan, length and width. A cross bearer separates the
# spans at every slab joint. Vertical spans have the drive end to the north.
WINDOWS = [
    (2, 666, 155, 152, 37, True),
    (6, 646, 445, 156, 31, True),
    (11, 646, 571, 42, 31, True),
    (7, 822, 369, 190, 31, False),
    (9, 201, 611, 230, 29, False),
    (10, 376, 611, 63, 29, False),
    (11, 740, 625, 156, 38, False),
    (12, 936, 625, 187, 80, False),
    (12, 961, 560, 29, 34, True),
    (13, 1167, 646, 214, 31, False),
]


def cutout(x, y, length, width, vertical):
    w, d = (width, length) if vertical else (length, width)
    return rect(w/32, d/32, .09, x/32, -y/32)


def bar(k, x, y, w, d, z, top, finish, r=0):
    k.plate(rect(w, d, r), top-z, finish=finish, at=(x, y, z), edge=.008)


def window(k, length, width):
    a, b = length/64, width/64
    # The steel retainer has a recessed lip for the safety laminate.
    k.plate(rect(2*a+.19, 2*b+.19, .13), .226, holes=[rect(2*a-.16,2*b-.16,.062)],
            at=(0,0,-.214), edge=.014, finish='iron', wear=.93)
    k.plate(rect(2*a-.10,2*b-.10,.056), .038, at=(0,0,-.043), edge=.006,
            finish='film', group='guards')
    # Clipped chrome battens bear on the glass. Paired shoe bolts on
    # either side carry the load into the frame, leaving the view open.
    spans = ceil(length/52) if width < 50 else 1
    for i in range(1, spans):
        x = -a+2*a*i/spans
        bar(k,x,0,.066,2*b-.01,-.081,.016,'iron')
        for s in (-1,1):
            bar(k,x,s*(b-.056),.21,.23,-.063,.021,'cold',.021)
            k.drum(.045,.044,n=6,at=(x,s*(b-.075),-.002),finish='dark')
    for s in (-1, 1):
        bar(k, 0, s*(b-.094), 2*a-.09,.083,-.39,-.051, 'deep')
        bar(k, 0, s*(b-.133), 2*a-.1,.042,-.16,-.084, 'brass')
        bar(k, s*(a-.13),0,.136,2*b-.025,-.45,-.055, 'slate')
    if width > 50:
        rejects(k)
        return
    # The return snakes under the bearer shoes. Its bleached, taut secondary
    # fibres divide at the saddles and pinch the pressure line against one lip.
    n = max(4, round(a*3.6))
    points = [(-a+2*a*i/n, .084*sin(i*1.52+a), -.269+.019*cos(i*2)) for i in range(n+1)]
    k.add(_tube(points, [.16+.041*sin(i*1.78) for i in range(n+1)], 9), finish='rind',group='tissue')
    k.add(_tube([(x,y-.044,z+.101) for x,y,z in points],
                [.055+.023*cos(i*1.4) for i in range(n+1)], 7), finish='skin',group='tissue')
    k.drum(.065, a*2, n=8, at=(0,b-.209,-.236), turn=(0,90,0), finish='steel')
    # Oil wicks back between the septa, interrupted at the steel battens.
    k.add(_tube([(x,y-.134,z+.045) for x,y,z in points],
                [.03+.013*cos(i*1.7) for i in range(n+1)], 6), finish='vein',group='tissue')
    for i in range(1,n,3):
        anchor,y,_ = points[i]
        for s in (-1,1):
            x = anchor+s*.12*sin(i*1.38)
            k.add(_tube([(x-.44,y,-.197),(x-.10,s*.097,-.135),
                         (x+.15,s*(b-.21),-.149),(x+.24,s*b,-.31)],
                        [.06,.091,.077,.037],7),finish='amber' if s==1 else 'horn')
    if length > 80:
        for x in (-a+.36, a-.36):
            bar(k,x,0,.088,2*b-.06,-.061,.020,'jacket')
        bar(k,-a+.64,-b+.169,.46,.108,-.31,-.108,'honey')


def rejects(k):
    # The broken-out copy is still stuck to its runner. Someone sorted the
    # bright metal cores out of the three offcuts before sending them back.
    for y in (-.81, .81):
        bar(k,0,y,5.63,.18,-.42,-.19,'iron')
    for x in (-2.47,-1.92,-1.37,-.82,-.27,.28,.83,1.38,1.93,2.48):
        k.drum(.134,1.71,n=10,turn=(90,0,0),at=(x,0,-.33),finish='dark')
    with k.placed(at=(-.64,.01,-.239),turn=-9):
        k.plate([(-.99,.65),(-.78,.86),(.77,.86),(.98,.65),(.98,-.84),
                 (.42,-.84),(.42,.18),(-.38,.18),(-.38,-.31),(-.59,-.19),
                 (-.79,-.29),(-.99,-.16)],.127,holes=[(0,.52,.176)],edge=.028,finish='wax')
        k.plate(circle(.30,n=12),.071,holes=[(0,0,.178)],at=(0,.52,.108),finish='resin')
        k.plate([(-.26,.27),(-.11,.15),(.07,.24),(.22,.15),(.22,-.27),(-.26,-.27)],
                .142, at=(-.84,-.64,0),finish='resin')
    for i in range(3):
        with k.placed(at=(.83+.47*i,-.05,-.228),turn=4-5*i):
            k.plate([(-.12,-.49),(.14,-.54),(.16,.39),(.09,.52),(-.14,.36)],
                    .109,finish='horn' if i==0 else 'wax')
    for s in (-1,1):
        k.add(_tube([(s*3,0,-.26),(s*2.35,.17,-.18),(s*2.01,.59,-.162),
                     (s*1.41,.84,-.123),(s*.93,.96,-.255),(s*.63,1.3,-.24)],
                    [.19,.14,.12,.08,.096,.14],8),finish='skin',group='tissue')
        bar(k,s*2.51,0,.13,2.42,-.07,.02,'cold')
        bar(k,s*2.67,0,.10,1.37,-.32,-.12,'warm')
    for x in (-1.98,.12,2.11):
        bar(k,x,0,.068,2.39,-.056,.016,'jacket')
        for s in (-1,1):
            bar(k,x,s*1.16,.22,.266,-.051,.021,'steel',.021)
            k.drum(.051,.039,n=6,at=(x,s*1.126,-.001),finish='dark')
    for s in (-1,1):
        bar(k,0,s*1.012,5.25,.04,-.051,.009,'steel')


def build(k):
    # Reinforced boots over the concealed elbow and each bearer. The ramp
    # at the store steps the wider return down to the tram's narrow conduit.
    for x,y,width,depth in [(335,611,43,32),(830,625,31,40),(646,536,36,39),
                            (1044,643,38,42),(714,369,34,32),(1276,646,9,33),
                            (961,581,36,17),(666,76,41,12)]:
        with k.placed(at=(x/32,-y/32,0)):
            bar(k,0,0,width/32,depth/32,-.088,.006,'slate',.073)
            for s in (-1,1):
                bar(k,0,s*depth/95,width/32-.094,.081,-.062,.02,'iron')
    for _, x, y, length, width, vertical in WINDOWS:
        with k.placed(at=(x/32,-y/32,0), turn=-90 if vertical else 0):
            window(k, length, width)
