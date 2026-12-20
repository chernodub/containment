"""Open-ended shaft liners, balance gear and recessed inspection stops."""

from kit.shapes import box_tube, outline, rect


MAIN = [(496, 220), (1048, 220), (1048, 360), (964, 360),
        (964, 528), (496, 528), (440, 472), (440, 276)]
SOUTH = [(400, 728), (972, 728), (972, 814), (924, 862),
         (636, 862), (592, 818), (400, 818)]


def p(x, y, z):
    return x / 32, -y / 32, z


def block(k, finish, x, y, w, d, base, top):
    k.plate(rect(w / 32, d / 32, 0), top - base, at=p(x, y, base),
            finish=finish, group="lining", wear=.12)


def liner(k, plan):
    # Cut the entire opening in one piece per pour, including re-entrant
    # corners. Recess each lower pour slightly behind the joint above it.
    opening = outline([(x / 32, -y / 32) for x, y in plan], 0)
    xs, ys = zip(*plan)
    x, y = (min(xs) + max(xs)) / 64, -(min(ys) + max(ys)) / 64
    for finish, base, top, setback in (
        ('well', -3.85, -.36, 0),
        ('depth', -9.25, -3.79, .04),
        ('night', -19, -9.19, .08),
    ):
        shell = rect((max(xs)-min(xs))/32 + 1 - setback,
                     (max(ys)-min(ys))/32 + 1 - setback, 0, x, y)
        k.plate(shell, top-base, holes=[opening.inset(-setback)],
                at=(0, 0, base), finish=finish, group="lining", wear=.04)


def guides(k, x, y, spacing):
    for side in (-1, 1):
        rail = x + side * spacing / 2
        for z, finish in ((-.85, 'hull'), (-5.6, 'well'), (-12.7, 'depth')):
            block(k, finish, rail, y+5, 11, 20, z-.17, z+.17)
        block(k, 'well', rail, y+15, 6, 6, -18.9, -.68)
        # Polished shoe tracks lose their reflection below the second tie.
        block(k, 'dark', rail, y+18, 3, 2, -6.2, -.75)


def balance(k, x, top):
    guides(k, x, 220, 64)
    # A short return hood takes the suspension line back into the gallery.
    block(k, 'well', x, 228, 16, 26, -.89, -.44)
    k.drum(.063, -top-.62, n=8, at=p(x, 235, (top-.62)/2), finish='brass', group='lining')
    block(k, 'dark', x, 235, 13, 9, top-.1, top+.16)
    block(k, 'pad', x, 235, 52, 13, top-2.36, top-.04)
    for i in range(5):
        z = top-.28-.39*i
        block(k, 'hull' if i < 2 else 'well', x, 238, 45, 12, z-.35, z)
    for dx in (-24, 24):
        block(k, 'hull', x+dx, 241, 5, 9, top-2.32, top-.07)
    for z in (top, top-2.18):
        block(k, 'dark', x, 236, 62, 18, z-.23, z)


def stop(k, x, y, z):
    block(k, 'depth', x, y, 86, 8, z-.25, z+1.85)
    block(k, 'well', x, y+3, 96, 13, z+1.7, z+1.98)
    block(k, 'well', x, y+11, 102, 32, z-.19, z)
    # Low recessed service slits pick out the lower storeys from the span.
    block(k, 'dark', x, y+10, 32, 9, z+1.57, z+1.86)
    block(k, 'brass', x, y+14, 25, 4, z+1.58, z+1.72)
    block(k, 'warm', x, y+16, 20, 2, z+1.59, z+1.69)
    for dx in (-41, 41):
        k.sweep(box_tube(.13, .16), [p(x+dx, y-4, z-1.11),
                                     p(x+dx, y+24, z-.1)], finish='depth', group='lining')


def build(k):
    liner(k, MAIN)
    liner(k, SOUTH)
    for y, x, width in ((220, 658, 282), (728, 683, 530)):
        for z, finish in ((-2.98, 'well'), (-7.82, 'depth')):
            block(k, finish, x, y, width, 15, z-.27, z)
            block(k, finish, x, y+6, width-3, 5, z-.08, z+.04)
    for z in (-2.15, -6.55):
        block(k, 'well', 441, 374, 12, 208, z-.28, z)
    balance(k, 560, -1.65)
    balance(k, 646, -2.52)
    stop(k, 746, 220, -6.25)
    guides(k, 800, 728, 116)
    stop(k, 518, 728, -4.65)

    # Recessed amber work light under a projecting steel visor.
    block(k, 'dark', 696, 226, 23, 19, -1.39, -1.19)
    block(k, 'amber', 696, 232, 17, 8, -1.52, -1.35)
    block(k, 'warm', 696, 235, 12, 4, -1.55, -1.42)
