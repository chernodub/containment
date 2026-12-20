"""Visiting liner's freight canister and the two powered berth claws."""

from kit import surface
from kit.shapes import circle, rect, round_bar, slot


def build(k):
    def point(x, y, z):
        return ((928 + x) / 32, -y / 32, z / 32)

    def block(x, y, w, d, low, high, finish, radius, edge=1, **options):
        k.plate(rect(w / 32, d / 32, r=radius / 32), (high - low) / 32,
                at=point(x, y, low), edge=edge / 32, finish=finish, **options)

    def pin(x, y, radius, low, high, finish):
        k.plate(circle(radius / 32, n=16), (high - low) / 32,
                at=point(x, y, low), edge=1 / 32, finish=finish, wear=.65)

    # Rolled shoulders over a deep, continuous pressure shell.
    block(0, 170, 154, 244, -8, 73, 'enamel', 20, 10)
    block(0, 153, 165, 190, 8, 64, 'marine', 19, 7)
    for y in (79,134,188,249):
        block(0,y,151,12,43,76.8,'iron',4,2)
        block(0,y,144,6,74,80,'liner',1)
        for side in (-1,1):
            block(side*68,y,21,19,51,82,'seal',3,2)
            pin(side*68,y,4.7,78,84,'dark')
    for s in (-1,1):
        block(s*39,124,13,146,60,77.4,'cold',4,2)
        block(s*58,220,17,40,58,75,'slate',3)
        for y in (207,217,227,237):
            block(s*58,y,13,4,73,78,'sky',1)
        # Recessed feed lines run back beneath the transverse ribs.
        block(s*7,159,9,38,70,75,'dark',2)
        block(s*7,158,5,37,74,76,'iron',1)
    block(0,239,58,18,71,77,'hull',3)
    for u in (-20,0,20):
        block(u,239,16,13,74,79,'marine',2)
        block(u,237,10,4,77,80,'steel',1)
    block(0, 191, 139, 14, 58, 79, 'cold', 5, 2)
    block(0, 278, 158, 26, 54, 75, 'steel', 6, 2)
    with k.collect() as lip:
        block(0, 280, 164, 28, 69, 79, 'pearl', 6)
    surface.subdivide(lip,.134,above=2.41)
    surface.tint(lip,0x505664,lambda p:surface.noise(p,4.5,3)**2,.93)
    surface.tint(lip,0x39263F,lambda p:(-p[:,1]*32-276)/17,.92)
    surface.frost(lip,mask=lambda p: (-p[:,1]*32-283)/10,amount=.98)
    block(0,292,146,4,73,79.7,'steel',1,.6)
    block(0, 263, 144, 10, 65, 81, 'cold', 3)

    for s in (-1, 1):
        block(s * 65, 193, 22, 26, 43, 81, 'iron', 6, 3)
        block(s * 39, 225, 12, 88, 63, 78, 'cold', 4, 2)

        # The dark floor closes the lifting eye below the worn casting rim.
        block(s * 39, 266, 25, 25, 68, 84, 'bone', 5, 1.5,
              holes=[slot(14 / 32, 5 / 32)], wear=.85)
        block(s * 39, 266, 19, 16, 74, 82, 'night', 4)

        # Outboard lug tied back to the transverse rail. A fork straddles
        # its bronze trunnion, leaving the pin visible between the tines.
        block(s * 76, 275, 24, 22, 48, 78, 'steel', 5, 2)
        pin(s * 85, 281, 6, 57, 82, 'brass')
        block(s * 90, 325, 28, 110, -7, 63, 'dark', 7, 3)
        block(s * 90, 330, 26, 94, 51, 69, 'iron', 6, 2)
        block(s * 94, 284, 16, 30, 55, 77, 'cold', 5, 2)
        for y in (273, 289):
            block(s * 88, y, 26, 8, 60, 80, 'pearl', 3)

        # Exposed ram along the outer edge, clear of the host roof.
        for start, end, radius, finish in (
            (293, 320, 4, 'steel'),
            (315, 344, 7, 'slate'),
            (312, 318, 8, 'steel'),
        ):
            k.sweep(round_bar(radius / 32, n=16),
                    [point(s * 95, y, 74) for y in (start, end)],
                    finish=finish, chamfer=1 / 32)

        # Fixed saddle carries the pivot through the pale knuckle.
        block(s * 89, 351, 28, 44, 56, 83, 'cold', 7, 3)
        block(s * 87, 350, 24, 30, 74, 92, 'saffron', 7, 2,
              holes=[circle(6 / 32, n=16)])
        pin(s * 87, 350, 8, 80, 90, 'iron')
        # Pivot arms pull the hooked strike back into the cylinder bed.
        block(s*81, 321, 10, 52, 69, 84, 'marine', 4, 1.5)
        block(s*81, 317, 6, 43, 82, 86, 'steel', 2)
        block(s*81, 294, 14, 14, 76, 86, 'iron', 3)
        pin(s*82, 293, 3.5, 83, 87, 'steel')
        pin(s*85, 281, 3.4, 80, 84, 'iron')
        block(s*39, 219, 8, 49, 73, 79.5, 'steel', 2)
        block(s*39, 246, 14, 9, 70, 81, 'liner', 2, 1)
        block(s*60, 267, 9, 10, 71, 83, 'slate', 2, 1)
        pin(s*60,267,2.6,81,84,'steel')

        # Loaded hinge and split brake. Contact strips on the jaws are
        # polished under load while the adjacent casting has oxidised.
        block(s*91,371,25,17,8,66,'marine',4,2)
        block(s*91,378,21,5,12,54,'iron',1)
        block(s*91,380,14,4,22,47,'dark',1)
        for y in (302,319,331):
            block(s*81,y,11,4,81,87,'seal',1)
        for z in (18,44,55):
            block(s*91,379,19,6,z,z+4,'steel',1,.6)
        pin(s*87,350,4.8,90,94,'steel')
        pin(s*87,350,2.6,92,95,'dark')
        block(s*88,366,21,8,78,87,'dark',2)
        block(s*88,369,14,4,83,86,'signal',1,.5)
        block(s*88,366,20,7,85.6,88,'slate',1,.5)

        # Paired wet and dry umbilicals. The orange return bows over
        # the jaw and both heads terminate in compression collars.
        for j,mat in enumerate(('hose','rubber')):
            x=67-j*12
            pin(x*s,282,6,76,82,'iron')
            pin(x*s,282,4.6,80,85,'brass' if j==0 else 'steel')
            pin(x*s,282,3.2,83,87,'pad')
            y=337-j*12
            pin(96*s,y,5,72,81,'brass')
            pin(96*s,y,3.9,79,84,'steel')
            k.hose([point(s*a,b,c) for a,b,c in [
                (x,282,85),(x+1,283,94),(77,288,98+4*j),
                (96,301,96+5*j),(100,y-6,92),(96,y,82)]],
                radius=(2.25-j*.4)/32,n=8,ends=False,finish=mat)

    # An offset keeper is still folded into the returning lid.
    block(-19,219,24,17,70,75,'dark',4)
    block(-19,219,19,6,73,78,'steel',2)
    for x in (-27,-11):
        block(x,219,5,13,72,79,'liner',1)
