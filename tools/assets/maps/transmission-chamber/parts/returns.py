"""Outboard service well. Plan coordinates in metres, south positive."""

from kit.shapes import rect


def build(k):
    k.finishes.update({
        'return_void': ('soft', 0x0C151E, 0x101C25),
        'return_cast': ('paint', 0x192C38, 0x213742),
        'return_oxide': ('paint', 0x273C46, 0x304650),
        'return_jacket': ('soft', 0x584831, 0x65563E),
    })

    # Stagger buried faces wherever neighbouring castings overlap.
    bed_depth = -2.59

    def mass(x0, y0, x1, y1, top, finish='cast', base=None):
        nonlocal bed_depth
        if base is None:
            bed_depth -= .014
            base = bed_depth
        k.plate(rect(x1-x0, y1-y0, .09), top-base,
                at=((x0+x1)/2, -(y0+y1)/2, base), edge=.035,
                finish='return_'+finish, wear=.18, group='static')

    def line(points, z, radius, finish):
        k.pipe([(x, -y, z) for x, y in points], radius, n=10,
               bend=.84, ends=(None, None), finish='return_'+finish,
               group='static')

    # A continuous second bulkhead steps out around the hoist. The deep
    # shoulders leave the bed visible on both sides of the cable bundle.
    mass(-10, .4, 15.5, 3.7, .31)
    mass(-10.4, 3.35, -7.1, 41.5, .15)
    mass(-7.45, 39.6, 21.8, 43.1, -.12)
    mass(21.3, 39.9, 24.2, 46, -.28)
    mass(23.8, 44.1, 36.2, 47, -.39)
    mass(34.95, 37, 36.17, 44.5, -.48)
    mass(-7.4, 3.45, -2.1, 7.6, -.33, 'void')
    mass(-6.9, 3.55, -2.65, 7.18, -.07, 'oxide')
    mass(11.9, 3.4, 14.19, 9.16, -.22)
    mass(12.55, 4.1, 13.87, 8.86, -.09, 'oxide', -.42)

    # Paired swept returns pass below the western hatch mouths and loop
    # behind the lock. Offset both elbows to keep the jackets apart.
    for offset, radius, finish in [(0, .46, 'oxide'), (1.03, .32, 'jacket')]:
        line([(12.4, 6.9-offset), (1-offset, 6.9-offset),
              (-3.65-offset, 11.55-offset), (-3.65-offset, 28.1+offset),
              (4.65-offset, 36.4+offset), (19.8-offset, 36.4+offset),
              (24.7-offset, 41.3+offset), (31.7, 41.3+offset)],
             -1.23, radius, finish)

    # Incoming transverse run at deck y=593. A sunken junction takes the
    # bend, with a cast saddle crossing the two trunks on its outer face.
    mass(-7.35, 16.65, -2.38, 20.48, -.52, 'void')
    mass(-6.31, 17.04, -2.71, 20.09, -.34)
    mass(-5.65, 16.85, -4.98, 20.28, -.21, 'oxide', -.61)
    line([(-2.95, 18.53), (-.93, 18.53)], -1.14, .43, 'jacket')
    mass(-7.32, 24.24, -5.69, 30.8, -.46)
    mass(-7.48, 30.54, -3.58, 40.1, -.62, 'void')
    mass(-6.81, 31.12, -4.02, 39.86, -.38)
    mass(-4.3, 35.17, 2.03, 39.97, -.73, 'cast')

    # Support the full rear lock casting down to the shared bed. The
    # outboard boss receives both trunks and the pressure-lock takeoff.
    mass(7.81, 32.47, 14.69, 35.01, -.29, 'void')
    mass(9.86, 34.86, 12.64, 38.19, -.46)
    mass(10.24, 35.21, 12.26, 37.93, -.32, 'oxide', -.63)
    mass(9.28, 38.04, 13.22, 39.84, -.83, 'void')
    mass(15.27, 32.08, 19.84, 34.24, -.77)
    mass(18.86, 31.96, 21.36, 35.29, -.59, 'oxide')

    # Aft collector turns into the hoist support beneath the two flanges.
    mass(20.64, 34.03, 22.76, 35.18, -.87)
    line([(21.67,34.45),(21.67,37.42),(24.65,37.42)], -1.56, .39, 'oxide')

    # Low counterweight housing behind the shaft's closed back (y=38.71).
    # Leave the shaft, runners and sheaves entirely to machinery.py.
    mass(27.93, 38.76, 34.24, 40.19, -.64, 'void')
    mass(30.03, 39.88, 34.02, 44.37, -.51)
    mass(30.52, 40.26, 33.67, 43.66, -.36, 'oxide', -.72)
    mass(27.24, 39.97, 28.29, 44.26, -.57)
    mass(24.03, 35.97, 25.56, 38.62, -.87)
    line([(24.79, 37.86), (24.79, 39.5), (28.16, 39.5)],
         -1.42, .37, 'oxide')
