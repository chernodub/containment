"""Stock feeds west into the shear. The nest keeps the masters in pairs."""

from math import cos, pi, sin

from kit.shapes import _tube, circle, rect


def shear(k):
    # South-west datum. Leave the mouth open through every layer of the bed.
    def bed(inset, back, left, right, throat):
        end = 266/32 - inset
        return [(inset, inset), (left, inset), (left, throat), (right, throat),
                (right, inset), (end, inset), (end, back), (inset, back)]

    k.plate(bed(0, 82/32, .61, 1.43, 1.54), .24, at=(0, 0, -.06), finish='rubber')
    k.plate(bed(.09, 1.83, .55, 1.49, 1.62), .47, at=(0, 0, .14),
            r=.055, edge=.04, finish='slate')
    k.plate(bed(.035, 1.91, .59, 1.45, 1.58), .16, at=(0, 0, .57),
            r=.035, edge=.025, finish='jacket', wear=.9)

    # Sloped spillway sockets into both cheeks. Two curls caught under the knife.
    k.plate(rect(.99, 1.66), .07, turn=(18, 0, 0), at=(1.02, .826, .322), finish='dark')
    for x, y, z in [(1.37, .82, .504), (1.21, .29, .334)]:
        path = [(x-.026*i, y+.108*cos(i*.64), z+.108*sin(i*.64)) for i in range(19)]
        k.add(_tube(path, [.032]*len(path), 7), finish='steel')

    # Cross rollers in a recessed feed bed, with a bearing rail on each side.
    k.plate(rect(5.81, 1.28, .06), .065, at=(5.18, .97, .70), finish='pad')
    for y in (.31, 1.63):
        k.plate(rect(5.93, .165, .042), .185, at=(5.17, y, .69), finish='deep')
    for x in (2.59, 3.86, 5.13, 6.40, 7.67):
        k.drum(.103, 1.32, turn=(90, 0, 0), at=(x, .97, .755), n=12, finish='iron')
    for y, length in ((.721, 6.49), (1.219, 5.76)):
        k.plate(rect(length, .335, .016), .113, edge=.023, wear=1,
                at=(1.472+length/2, y, .834), finish='steel')

    # Fixed anvil, bolted ram and the exposed bright bevel of the moving blade.
    k.plate(rect(.68, 1.46, .06), .15, at=(1.83, .97, .706), finish='dark')
    for y in (.287, 1.653):
        k.plate(rect(.91, .363, .056), .308, at=(1.777, y, .698), finish='sea')
        k.drum(.107, .087, n=6, at=(2.053, y, 1.013), finish='iron')
    k.plate(rect(.46, 1.56, .046), .129, at=(1.633, .97, .924), finish='cold', wear=.96)
    k.plate(rect(.189, 1.13), .177, at=(1.401, .97, .832), edge=.045, finish='alloy')


def pinion(k, x, casting):
    teeth = []
    for i in range(10):
        for step, radius in ((0, .374), (.09, .47), (.47, .47), (.56, .374)):
            a = (i+step)*pi/5
            teeth.append((radius*cos(a), radius*sin(a)))
    with k.placed(at=(x, -1.65, .638)):
        # The second set of teeth is still growing, with two roots exposed.
        if casting:
            teeth = teeth[:-8] + [(.167,-.18),(.269,-.084)]
        k.plate(teeth, .148, holes=[(0, 0, .119)], edge=.013,
                finish='wax' if casting else 'steel')
        k.plate(circle(.232, n=16), .093, holes=[(0, 0, .14)],
                at=(0, 0, .125), finish='resin' if casting else 'iron')
        k.drum(.106,.298,n=10,at=(0,0,.138),finish='brass')


def sorting(k):
    # North-west datum. A continuous shell avoids a seam across the elbow.
    def shell(d, north):
        leg, end = 86/32-d, 186/32-d
        return [(d, north), (d, -206/32+d), (leg, -206/32+d),
                (leg, -leg), (end, -leg), (end, north)]

    trays = [(1.34, -1.65, 2.32, 1.55), (4.22, -1.65, 2.79, 1.55),
             (1.34, -4.46, 2.32, 3.51)]
    k.plate(shell(0, 0), .25, at=(0, 0, -.06), finish='rubber')
    k.plate(shell(.104, -.744), .45, at=(0, 0, .152), edge=.04, finish='sea')
    k.plate(shell(.036, -.66), .204, at=(0, 0, .526), edge=.024, finish='jacket',
            recesses=[(rect(w, h, .16, x, y), .13, .025) for x, y, w, h in trays])
    for x, y, w, h in trays:
        k.plate(rect(w-.093, h-.093, .122), .088, at=(x, y, .576), finish='pad')

    pinion(k, .81, False)
    pinion(k, 1.87, True)
    for y in (-1.35, -1.95):
        k.plate([(-.94, -.24), (.89, -.24), (1, -.13), (1, .13), (.89, .24),
                 (-.94, .24), (-.94, .102), (-.415, .102), (-.415, -.102), (-.94, -.102)],
                .117, holes=[(.697, 0, .11)], at=(4.22, y, .64), finish='brass' if y < -1.5 else 'resin', edge=.018)

    for x, length in ((.77, 2.69), (1.34, 2.37), (1.91, 2.91)):
        k.drum(.143, length, at=(x, -5.91+length/2, .769), turn=(90, 0, 0),
               n=12, finish='steel')
        k.drum(.193, .248, at=(x, -5.716, .78), turn=(90, 0, 0), n=12, finish='iron')

    # Matching bands of turned steel where each mandrel was gauged.
    for x, y in ((.77,-4.05),(1.34,-4.29),(1.91,-3.86)):
        for dy in (0,.18):
            k.drum(.163, .109, at=(x,y+dy,.769), turn=(90,0,0),n=12,finish='alloy')

    # One strand dives into the liner between rods and bites over each shaft.
    path = [(.32, -4.49, .62)]
    for x in (.77, 1.34, 1.91):
        path.extend([(x-.202, -4.45, .803), (x, -4.41, .947),
                     (x+.167, -4.384, .87), (x+.28, -4.36, .623)])
    k.add(_tube(path, [.088, .078, .094, .073, .082, .083, .099, .079,
                       .086, .071, .09, .08, .077], 10), finish='rind')


def build(k):
    with k.placed(at=(404/32, -668/32, 0)):
        shear(k)
    with k.placed(at=(912/32, -346/32, 0)):
        sorting(k)
