"""West outfall basket strainer and flush service gratings."""

from kit import surface
from kit.shapes import fasteners, plate, rect, round_bar, sweep


def build(kit):
    def slab(finish, x, y, width, depth, low, high, radius=.03, holes=()):
        return kit.add(plate(rect(width, depth, radius), high - low, holes=holes), finish,
                at=(x / 32, -y / 32, low), wear=.48)

    # Keep both north shoulders empty above their sightline limits.
    slab('iron', 476, 418, 164 / 32, 64 / 32, -.12, .10)
    slab('deep', 476, 426, 162 / 32, 46 / 32, .06, .395)
    slab('sea', 476, 435, 160 / 32, 26 / 32, .35, .81, .08)
    slab('pad', 476, 449, 4.88, 4 / 32, .03, .76)
    for i in range(-9, 10):
        slab('dark', 476 + 8*i, 450, .085, 3 / 32, .07, .79, .018)
    slab('iron', 476, 448, 5, 8 / 32, .745, .825)

    # Three removable screens. The middle bail lies folded into its recess.
    for x in (426, 476, 526):
        slab('iron', x, 436, 1.49, .76, .77, .88, .08,
             holes=[rect(1.13, .52, .06)])
        slab('rubber', x, 436, 1.17, .56, .78, .835)
        for i in range(-2, 3):
            slab('dark', x + i*6, 436, .085, .57, .81, .854, .015)
        bolts = [((x + dx)/32, -(436 + dy)/32, .88)
                 for dx in (-21, 21) for dy in (-7, 7)]
        kit.add(fasteners(bolts, size=.085, washer=True), 'steel')

    path = [(x/32, -y/32, z) for x, y, z in
            [(463, 431, .81), (463, 431, .905), (463, 440, .905),
             (489, 440, .905), (489, 431, .905), (489, 431, .81)]]
    kit.add(sweep(round_bar(.035, n=8), path, bend=.065, up=(1, 0, 0)),
            'steel', wear=.9)

    # Recess the lens below the projecting iron brow.
    slab('deep', 476, 449, 1.46, 5.5 / 32, .51, .77)
    slab('live', 476, 451, 1.19, 2 / 32, .57, .715, .012)
    # A pair of polished skids ends at the folded bail. Grit remains where
    # the removable screens shed it into the return slots.
    for x in (427,525):
        shoe=slab('iron', x, 401, .49, .85, .061, .164, .059)
        surface.subdivide(shoe,.118)
        surface.tint(shoe,0x71442C,lambda v: surface.noise(v,4.7,28),.92)
        slab('steel', x, 403, .176, .83, .129, .204)
        slab('brass', x, 411, .41, .134, .354, .472)
    for x,y in [(410,432),(416,438),(512,437),(536,431)]:
        slab('brass',x,y,.17,.082,.806,.866,.02)

    for x, y, facing in ((438, 138, 1), (1212, 250, 1),
                         (582, 888, -1), (1132, 848, -1)):
        slab('night', x, y, 2, 1.5, -.16, -.045)
        slab('iron', x, y, 2.10, 1.60, -.08, .018, .075,
             holes=[rect(1.76, 1.26, .055)])
        for i in range(-3, 4):
            slab('dark', x + i*7, y, .105, 1.31, -.065, .005, .018)
        # Inboard keeper turns with the access side, clear of the glow centre.
        slab('sea', x + facing*14, y + facing*16, .39, .18, -.07, .017)
