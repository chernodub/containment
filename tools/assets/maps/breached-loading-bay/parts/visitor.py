"""Visiting liner's freight canister and the two powered berth claws."""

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
    block(0, 232.5, 154, 119, -8, 73, 'enamel', 20, 10)
    block(0, 191, 139, 14, 58, 79, 'cold', 5, 2)
    block(0, 278, 158, 26, 54, 75, 'steel', 6, 2)
    block(0, 280, 164, 28, 69, 79, 'pearl', 6)
    block(0, 263, 144, 10, 65, 81, 'cold', 3)

    for s in (-1, 1):
        block(s * 65, 193, 22, 26, 43, 82, 'iron', 6, 3)
        block(s * 42, 225, 12, 88, 63, 78, 'cold', 4, 2)

        # The dark floor closes the lifting eye below the worn casting rim.
        block(s * 42, 266, 25, 25, 68, 84, 'bone', 5, 1.5,
              holes=[slot(14 / 32, 5 / 32)], wear=.85)
        block(s * 42, 266, 19, 16, 74, 82, 'night', 4)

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
        block(s * 87, 350, 24, 30, 74, 92, 'pearl', 8, 2,
              holes=[circle(6 / 32, n=16)])
        pin(s * 87, 350, 8, 80, 90, 'iron')
        pin(s * 87, 350, 3, 88, 92, 'steel')
        # Pivot arms pull the hooked strike back into the cylinder bed.
        block(s*81, 321, 10, 52, 69, 84, 'slate', 4, 1.5)
        block(s*81, 317, 6, 43, 82, 86, 'steel', 2)
        block(s*81, 294, 14, 14, 76, 86, 'iron', 3)
        pin(s*82, 293, 3.5, 83, 87, 'steel')
        pin(s*85, 281, 3.4, 80, 84, 'iron')
        block(s*42, 219, 8, 49, 73, 79.5, 'steel', 2)
        block(s*42, 246, 14, 9, 70, 81, 'liner', 2, 1)
        block(s*60, 267, 9, 10, 71, 83, 'slate', 2, 1)
        pin(s*60,267,2.6,81,84,'steel')

    # An offset keeper is still folded into the returning lid.
    block(-19,219,24,17,70,75,'dark',4)
    block(-19,219,19,6,73,78,'steel',2)
    for x in (-27,-11):
        block(x,219,5,13,72,79,'liner',1)

