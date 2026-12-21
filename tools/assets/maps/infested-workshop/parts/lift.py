"""Lower stop of the service lift, permanently open to the workshop."""

from pathlib import Path
from runpy import run_path

from kit.shapes import rect


class _ParkedCar:
    """Bake the landing's three pickup stops per side into the static mesh."""

    def __init__(self, kit):
        self.kit = kit
        self.drum = kit.drum
        self.placed = kit.placed
        self.lathe = kit.lathe
        self.sweep = kit.sweep
        self.travel = {'static': 0}

    def pivot(self, group, at):
        side = -1 if group.startswith('door-left') else 1
        self.travel[group] = (898 + side * 48) / 32 - at[0]

    def plate(self, *args, at, group='static', **options):
        x, y, z = at
        self.kit.plate(*args, at=(x + self.travel[group], y, z), **options)


def build(k):
    source = Path(__file__).resolve().parents[2] / 'service-shaft-landing/parts/car.py'
    car = run_path(str(source))
    point = car['point']
    with k.placed(at=point(420 - 898, 70 - 518, 0)):
        car['build'](_ParkedCar(k))
        for x, y in ((878, 436), (918, 476)):
            k.drum(.07, 7, n=10, at=point(x, y, 2.49 + 3.5), finish='rope')

    def lining(finish, x, y, width, depth, bottom, top):
        k.plate(rect(width / 32, depth / 32, .018), top - bottom,
                at=point(x, y, bottom), finish=finish)

    # Recessed sump and U-shaped sleeve. Leave the sill and its tracks free.
    lining('pad', 420, -14.5, 142, 165, -1.65, -1.49)
    lining('hull', 420, -92, 144, 12, -1.60, 2.78)
    for side in (-1, 1):
        lining('hull', 420 + side * 69.5, -9.5, 5, 157, -1.59, 2.72)
        x = 420 + side * 58
        # The blade ends at y=-69, 12.5 mm clear of the rubber shoes.
        lining('dark', x, -79, 14, 18, -1.57, 3.12)
        lining('steel', x, -70, 6, 2, -1.55, 3.08)
